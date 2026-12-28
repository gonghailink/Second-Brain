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
  const roundId = cleanId(ownData(input, "roundId"), MAX_ROUND_ID);
  const scheduledAtMs = safeMs(ownData(input, "scheduledAtMs"));
  const windowRaw = ownData(input, "windowMs");
  const windowMs =
    typeof windowRaw === "number" &&
    Number.isSafeInteger(windowRaw) &&
    windowRaw >= 0
      ? windowRaw
      : 0;
  const deadlineMs =
    scheduledAtMs === null ? null : scheduledAtMs + windowMs;

  const expectedRaw = ownData(input, "expected");
  const expectedList: string[] = [];
  const expectedSet = new Set<string>();
  if (Array.isArray(expectedRaw)) {
    for (const entry of expectedRaw.slice(0, MAX_EXPECTED)) {
      const id = cleanId(entry, MAX_ID);
      if (id && !expectedSet.has(id)) {
        expectedSet.add(id);
        expectedList.push(id);
      }
    }
  }

  const arrivalsRaw = ownData(input, "arrivals");
  const okAt = new Map<string, number>();
  const failedSet = new Set<string>();
  const duplicateSet = new Set<string>();
  const unexpectedSet = new Set<string>();
  if (Array.isArray(arrivalsRaw)) {
    for (const entry of arrivalsRaw.slice(0, MAX_ARRIVALS)) {
      const id = cleanId(ownData(entry, "sourceId"), MAX_ID);
      if (!id) continue;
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
    onTime: complete && late.length === 0,
    deviations,
    sellable: 0,
  };
}
