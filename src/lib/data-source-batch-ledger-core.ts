// Data-source batch ledger core (批次账 round_id 账本核,
// 2026-12-28): one collection round is reconciled once —
// expected （应到） vs arrived （实到） vs missing （缺谁） vs
// late （迟到） vs failed — so "simultaneous collection" is
// auditable per round instead of guessed from three timers
// (mesh/design/collection-sync-mechanism-20261228.md §批次账本,
// data-fusion-chain-record-20261228.md 一个点火器）.
//
// Rules (fail-closed, missing dimension = 待补, never padded):
// - round_id is the batch anchor, generated from the planned
//   beat; a late arrival is marked late, never dressed as
//   on-time. Window = scheduledAtMs + windowMs.
// - (round_id, source) is the idempotency key: duplicate
//   arrivals for one source keep the earliest and are named,
//   never double-counted.
// - Arrivals for sources not expected this round are named
//   unexpected, never silently absorbed.
// - A failed arrival is not an arrival: the source stays in
//   missing until an ok arrival lands.
// - complete = every expected source has an ok arrival
//   (late allowed but flagged); anything else is deviation.
//
// Pure function, no I/O. Input is read through an
// own-enumerable data-descriptor snapshot, read once:
// inherited expected lists / arrivals must not impersonate a
// real round, and accessor properties are never invoked.
// Array elements are descriptor-read too (slice/iteration
// would invoke element getters). Truncation is never silent:
// an expected list over cap or carrying unreadable/invalid
// entries is named in `rejected` and can never read
// complete — the truncated tail could hide missing sources.
// An unreadable schedule/window is named and onTime stays
// false: lateness unknown is not on-time.

export interface BatchLedgerDeviation {
  sourceId: string;
  kind: "missing" | "late" | "failed" | "duplicate" | "unexpected";
  lateByMs?: number;
}

export interface DataSourceBatchLedger {
  roundId: string | null;
  expected: number;
  arrived: number;
  missing: string[];
  late: string[];
  failed: string[];
  duplicates: string[];
  unexpected: string[];
  complete: boolean;
  onTime: boolean;
  deviations: BatchLedgerDeviation[];
  rejected: string[];
  sellable: 0;
}

const MAX_EXPECTED = 1024;
const MAX_ARRIVALS = 4096;
const MAX_ID = 128;
const MAX_ROUND_ID = 64;

function ownData(obj: unknown, key: string): unknown {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    return undefined;
  }
  const d = Object.getOwnPropertyDescriptor(obj, key);
  return d && d.enumerable && "value" in d ? d.value : undefined;
}

// Descriptor-read array snapshot: elements are own
// enumerable data descriptors only (accessor/hidden/sparse
// slots read as the UNREADABLE sentinel, getter never
// called); non-index own keys are named pollution. Returns
// at most `cap` entries plus whether the raw list ran over.
const UNREADABLE = Symbol("unreadable");

function arraySnapshot(
  raw: unknown,
  cap: number,
  label: string,
  rejected: string[],
): { entries: unknown[]; overCap: boolean } {
  if (!Array.isArray(raw)) return { entries: [], overCap: false };
  for (const key of Object.getOwnPropertyNames(raw)) {
    if (key === "length") continue;
    const n = Number(key);
    if (!Number.isInteger(n) || n < 0 || String(n) !== key) {
      rejected.push(`${label}_extra_key`);
      break;
    }
  }
  if (Object.getOwnPropertySymbols(raw).length > 0) {
    rejected.push(`${label}_extra_key`);
  }
  const overCap = raw.length > cap;
  if (overCap) rejected.push(`${label}_over_cap`);
  const entries: unknown[] = [];
  const limit = Math.min(raw.length, cap);
  for (let i = 0; i < limit; i++) {
    const d = Object.getOwnPropertyDescriptor(raw, i);
    entries.push(
      d && d.enumerable && "value" in d ? d.value : UNREADABLE,
    );
  }
  return { entries, overCap };
}

function cleanId(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  if (value.length === 0 || value.length > max) return null;
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    if (c < 0x20 || c === 0x7f || c === 0xfffd) return null;
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = value.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return null;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) {
      return null;
    }
  }
  return value;
}

function safeMs(value: unknown): number | null {
  return typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value > 0
    ? value
    : null;
}

export function dataSourceBatchLedger(
  input: unknown,
): DataSourceBatchLedger {
  const rejected: string[] = [];
  const roundId = cleanId(ownData(input, "roundId"), MAX_ROUND_ID);
  const scheduledAtMs = safeMs(ownData(input, "scheduledAtMs"));
  if (scheduledAtMs === null) rejected.push("invalid_scheduled_at");
  const windowRaw = ownData(input, "windowMs");
  const windowValid =
    typeof windowRaw === "number" &&
    Number.isSafeInteger(windowRaw) &&
    windowRaw >= 0;
  if (!windowValid) rejected.push("invalid_window");
  const windowMs = windowValid ? (windowRaw as number) : 0;
  const deadlineMs =
    scheduledAtMs === null ? null : scheduledAtMs + windowMs;

  const expectedSnap = arraySnapshot(
    ownData(input, "expected"),
    MAX_EXPECTED,
    "expected",
    rejected,
  );
  const expectedList: string[] = [];
  const expectedSet = new Set<string>();
  let expectedTrustworthy = !expectedSnap.overCap;
  for (const entry of expectedSnap.entries) {
    const id =
      entry === UNREADABLE ? null : cleanId(entry, MAX_ID);
    if (!id) {
      rejected.push("invalid_expected_id");
      expectedTrustworthy = false;
      continue;
    }
    if (!expectedSet.has(id)) {
      expectedSet.add(id);
      expectedList.push(id);
    }
  }

  const arrivalsSnap = arraySnapshot(
    ownData(input, "arrivals"),
    MAX_ARRIVALS,
    "arrivals",
    rejected,
  );
  const okAt = new Map<string, number>();
  const failedSet = new Set<string>();
  const duplicateSet = new Set<string>();
  const unexpectedSet = new Set<string>();
  {
    for (const entry of arrivalsSnap.entries) {
      const id =
        entry === UNREADABLE
          ? null
          : cleanId(ownData(entry, "sourceId"), MAX_ID);
      if (!id) {
        rejected.push("invalid_arrival_id");
        continue;
      }
      if (!expectedSet.has(id)) {
        unexpectedSet.add(id);
        continue;
      }
      const status = ownData(entry, "status");
      if (status !== "ok") {
        if (!okAt.has(id)) failedSet.add(id);
        continue;
      }
      const arrivedAtMs = safeMs(ownData(entry, "arrivedAtMs"));
      if (arrivedAtMs === null) {
        if (!okAt.has(id)) failedSet.add(id);
        continue;
      }
      failedSet.delete(id);
      const prev = okAt.get(id);
      if (prev === undefined) {
        okAt.set(id, arrivedAtMs);
      } else {
        duplicateSet.add(id);
        if (arrivedAtMs < prev) okAt.set(id, arrivedAtMs);
      }
    }
  }

  const missing: string[] = [];
  const late: string[] = [];
  const deviations: BatchLedgerDeviation[] = [];
  for (const id of expectedList) {
    const at = okAt.get(id);
    if (at === undefined) {
      missing.push(id);
      deviations.push({
        sourceId: id,
        kind: failedSet.has(id) ? "failed" : "missing",
      });
    } else if (deadlineMs !== null && at > deadlineMs) {
      late.push(id);
      deviations.push({
        sourceId: id,
        kind: "late",
        lateByMs: at - deadlineMs,
      });
    }
  }
  for (const id of duplicateSet) {
    deviations.push({ sourceId: id, kind: "duplicate" });
  }
  for (const id of unexpectedSet) {
    deviations.push({ sourceId: id, kind: "unexpected" });
  }

  const complete =
    roundId !== null &&
    expectedTrustworthy &&
    expectedList.length > 0 &&
    missing.length === 0;

  return {
    roundId,
    expected: expectedList.length,
    arrived: okAt.size,
    missing,
    late,
    failed: [...failedSet].filter((id) => !okAt.has(id)),
    duplicates: [...duplicateSet],
    unexpected: [...unexpectedSet],
    complete,
    onTime:
      complete &&
      late.length === 0 &&
      scheduledAtMs !== null &&
      windowValid,
    deviations,
    rejected,
    sellable: 0,
  };
}
