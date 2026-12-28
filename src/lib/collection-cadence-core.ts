// Collection run-cadence check (器官线, 2026-12-23): steady_acceptance
// only proves the latest entry is fresh; a source can look fresh today
// yet have run in bursts with long silent gaps. This face checks the
// run rhythm over a 14-day window: active-day coverage, longest
// inactive gap, current streak, last-active age. There is no collector
// run-log table, so the basis is honestly labelled entry_day_proxy
// (distinct UTC days carrying entries), never dressed up as a run log.
// Read-only; ignition stays commander order; sellable=0.
export const CADENCE_WINDOW_DAYS = 14;
const DAY_MS = 86400_000;
const MAX_ROWS = 4096;
const MAX_ACTIVE_AT = 4096;
const ROW_KEYS = ["source", "active_at"] as const;

// Rows arrive from a stored/DB face: read each field and active
// timestamp once from own-enumerable data descriptors. Inherited
// fields cannot impersonate a producer row, accessors are refused
// without being called, and hidden/symbol/ghost keys or polluted
// arrays refuse the whole input instead of changing between
// validation and the rhythm calculation.
function snapshotArray(raw: unknown, max: number): unknown[] {
  const bad = (): never => { throw new Error("bad_collection_cadence_input"); };
  if (!Array.isArray(raw) || raw.length > max) bad();
  const arr = raw as unknown[];
  if (Reflect.ownKeys(arr).length !== arr.length + 1) bad();
  const out: unknown[] = [];
  for (let i = 0; i < arr.length; i++) {
    const d = Object.getOwnPropertyDescriptor(arr, String(i));
    if (!d || !d.enumerable || !("value" in d))
      throw new Error("bad_collection_cadence_input");
    out.push(d.value);
  }
  return out;
}

function snapshotRow(raw: unknown): CollectionCadenceRow {
  const bad = (): never => { throw new Error("bad_collection_cadence_input"); };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) bad();
  if (Reflect.ownKeys(raw as object).length !== ROW_KEYS.length) bad();
  const out: Record<string, unknown> = {};
  for (const k of ROW_KEYS) {
    const d = Object.getOwnPropertyDescriptor(raw as object, k);
    if (!d || !d.enumerable || !("value" in d))
      throw new Error("bad_collection_cadence_input");
    out[k] = d.value;
  }
  const source = out.source;
  if (typeof source !== "string" || !source || source.length > 256 ||
      /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(source)) bad();
  out.active_at = snapshotArray(out.active_at, MAX_ACTIVE_AT);
  return out as CollectionCadenceRow;
}

export type CollectionCadenceRow = {
  source: string;
  active_at: number[]; // ms timestamps of activity (any within a day)
};

export function evaluateCollectionCadence(
  sources: CollectionCadenceRow[],
  nowMs: number,
  windowDays: number = CADENCE_WINDOW_DAYS,
) {
  if (
    !Number.isFinite(nowMs) ||
    nowMs <= 0 ||
    !Number.isInteger(windowDays) ||
    windowDays < 2 ||
    windowDays > 90
  )
    throw new Error("bad_collection_cadence_input");
  const snapped = snapshotArray(sources, MAX_ROWS).map(snapshotRow);
  const todayIdx = Math.floor(nowMs / DAY_MS);
  const firstIdx = todayIdx - windowDays + 1;
  const counts = { steady: 0, degraded: 0, not_steady: 0, no_data: 0 };
  const seen = new Set<string>();
  const rows = snapped.map((s) => {
    if (
      seen.has(s.source) ||
      s.active_at.some(
        (t) => !Number.isFinite(t) || t < 0 || t > nowMs,
      )
    )
      throw new Error("bad_collection_cadence_input");
    seen.add(s.source);
    const active = new Set<number>();
    for (const t of s.active_at) {
      const idx = Math.floor(t / DAY_MS);
      if (idx >= firstIdx && idx <= todayIdx) active.add(idx);
    }
    let longestGap = 0;
    let gap = 0;
    for (let idx = firstIdx; idx <= todayIdx; idx++) {
      if (active.has(idx)) gap = 0;
      else {
        gap++;
        if (gap > longestGap) longestGap = gap;
      }
    }
    let streak = 0;
    for (let idx = todayIdx; idx >= firstIdx && active.has(idx); idx--)
      streak++;
    const lastIdx = active.size ? Math.max(...active) : null;
    const lastAge = lastIdx === null ? null : todayIdx - lastIdx;
    const coverage = active.size / windowDays;
    let state: keyof typeof counts;
    if (active.size === 0) state = "no_data";
    else if (lastAge !== null && lastAge <= 1 && longestGap <= 1 && coverage >= 0.8)
      state = "steady";
    else if (lastAge !== null && lastAge <= 3 && longestGap <= 4 && coverage >= 0.5)
      state = "degraded";
    else state = "not_steady";
    counts[state]++;
    return {
      source: s.source,
      state,
      active_days: active.size,
      coverage: Math.round(coverage * 1000) / 1000,
      longest_gap_days: longestGap,
      current_streak_days: streak,
      last_active_age_days: lastAge,
    };
  });
  const verdict =
    rows.length === 0
      ? "no_sources"
      : counts.not_steady + counts.no_data > 0
        ? "not_steady"
        : counts.degraded > 0
          ? "degraded"
          : "steady";
  return {
    ok: true as const,
    verdict,
    acceptance: verdict === "steady" ? ("pass" as const) : ("fail" as const),
    counts,
    sources: rows,
    source_count: rows.length,
    window_days: windowDays,
    basis: "entry_day_proxy" as const,
    thresholds: {
      steady: "last<=1d gap<=1d coverage>=0.8",
      degraded: "last<=3d gap<=4d coverage>=0.5",
    },
    checked_at: nowMs,
    ignition: "commander_order_only" as const,
    sellable: 0 as const,
  };
}
