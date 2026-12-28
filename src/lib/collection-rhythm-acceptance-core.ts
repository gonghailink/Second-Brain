// Collection rhythm acceptance (器官线, 2026-12-23): freshness
// (steady_acceptance) and run rhythm (run_cadence) were two separate
// faces — a source could look fresh today yet run in bursts, or keep
// a daily rhythm yet already be stale, and no single verdict caught
// either. This face merges both per source: pass only when fresh AND
// rhythm-steady; degraded when stale or rhythm-degraded; fail on
// overdue/no_data/not_steady. Mismatches are named, never hidden.
// Basis stays honestly entry_day_proxy (no collector run-log table).
// Read-only; ignition commander order only; sellable=0.
import { evaluateCollectionSteady } from "./collection-steady-core";
import {
  evaluateCollectionCadence,
  CADENCE_WINDOW_DAYS,
} from "./collection-cadence-core";

export type CollectionRhythmRow = {
  source: string;
  entries: number;
  latest_at: number | null;
  active_at: number[];
};

const MAX_RHYTHM_SOURCES = 4096;
const RHYTHM_ROW_KEYS = new Set(["source", "entries", "latest_at", "active_at"]);

// Single own-enumerable snapshot per row, read once and shared by both
// sub-evaluators. Bare-reading each row twice (once per sub-evaluator)
// let an accessor hand steady one source/value and cadence another, so
// the combined verdict merged two different rows; inherited fields
// could impersonate a declared row and the sources array was unbounded.
function snapshotRhythmRows(sources: unknown): CollectionRhythmRow[] {
  if (!Array.isArray(sources) || sources.length > MAX_RHYTHM_SOURCES)
    throw new Error("bad_collection_rhythm_input");
  // Ghost/hidden/symbol keys on the list itself refuse the whole
  // input: the mapped snapshot handed to the sub-evaluators is a fresh
  // array, so list pollution would otherwise vanish before cadence's
  // own list check ever sees it.
  if (Reflect.ownKeys(sources).length !== sources.length + 1)
    throw new Error("bad_collection_rhythm_input");
  const rows: CollectionRhythmRow[] = [];
  for (let i = 0; i < sources.length; i++) {
    const desc = Object.getOwnPropertyDescriptor(sources, i);
    if (!desc || !("value" in desc) || !desc.enumerable)
      throw new Error("bad_collection_rhythm_input");
    const raw = desc.value;
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
      throw new Error("bad_collection_rhythm_input");
    const row: Record<string, unknown> = {};
    for (const key of Reflect.ownKeys(raw)) {
      if (typeof key !== "string" || !RHYTHM_ROW_KEYS.has(key))
        throw new Error("bad_collection_rhythm_input");
      const d = Object.getOwnPropertyDescriptor(raw, key);
      if (!d || !("value" in d) || !d.enumerable)
        throw new Error("bad_collection_rhythm_input");
      row[key] = d.value;
    }
    rows.push(row as CollectionRhythmRow);
  }
  return rows;
}

export function evaluateCollectionRhythm(
  sources: CollectionRhythmRow[],
  nowMs: number,
  windowDays: number = CADENCE_WINDOW_DAYS,
) {
  const snapshot = snapshotRhythmRows(sources);
  // Both sub-evaluators validate their own inputs and throw on garbage;
  // both now judge the same single snapshot of each row.
  const steady = evaluateCollectionSteady(
    snapshot.map((s) => ({
      source: s.source,
      entries: s.entries,
      latest_at: s.latest_at,
    })) as never,
    nowMs,
  );
  const cadence = evaluateCollectionCadence(
    snapshot.map((s) => ({ source: s.source, active_at: s.active_at })) as never,
    nowMs,
    windowDays,
  );
  const counts = { pass: 0, degraded: 0, fail: 0 };
  const mismatches: { source: string; kind: string }[] = [];
  const rows = steady.sources.map((s, i) => {
    const c = cadence.sources[i];
    let combined: keyof typeof counts;
    if (s.state === "fresh" && c.state === "steady") combined = "pass";
    else if (
      s.state === "overdue" ||
      s.state === "no_data" ||
      c.state === "not_steady" ||
      c.state === "no_data"
    )
      combined = "fail";
    else combined = "degraded";
    counts[combined]++;
    if (s.state === "fresh" && c.state !== "steady")
      mismatches.push({ source: s.source, kind: "fresh_but_bursty" });
    if (c.state === "steady" && s.state !== "fresh")
      mismatches.push({ source: s.source, kind: "rhythmic_but_stale" });
    return {
      source: s.source,
      entries: s.entries,
      freshness: s.state,
      rhythm: c.state,
      combined,
      active_days: c.active_days,
      coverage: c.coverage,
      longest_gap_days: c.longest_gap_days,
      current_streak_days: c.current_streak_days,
    };
  });
  const verdict =
    rows.length === 0
      ? "no_sources"
      : counts.fail > 0
        ? "not_steady"
        : counts.degraded > 0
          ? "degraded"
          : "steady";
  return {
    ok: true as const,
    verdict,
    acceptance: verdict === "steady" ? ("pass" as const) : ("fail" as const),
    counts,
    mismatches,
    sources: rows,
    source_count: rows.length,
    total_entries: steady.total_entries,
    window_days: windowDays,
    basis: "entry_day_proxy" as const,
    checked_at: nowMs,
    ignition: "commander_order_only" as const,
    sellable: 0 as const,
  };
}
