// Collection steady-run acceptance (器官线, 2026-12-23): catalogue
// counts alone never proved collection is running steady. Per-source
// freshness verdict against daily cadence: fresh <=36h, stale <=7d,
// overdue >7d, no_data = zero entries / no latest. Acceptance passes
// only when every source is fresh. Read-only; ignition stays commander
// order; sellable=0 until licence/pricing gates clear.
export const FRESH_MS = 36 * 3600_000;
export const STALE_MS = 7 * 24 * 3600_000;

export type CollectionSourceRow = {
  source: string;
  entries: number;
  latest_at: number | null;
};

export function evaluateCollectionSteady(
  sources: CollectionSourceRow[],
  nowMs: number,
) {
  if (!Array.isArray(sources) || !Number.isFinite(nowMs) || nowMs <= 0)
    throw new Error("bad_collection_steady_input");
  const counts = { fresh: 0, stale: 0, overdue: 0, no_data: 0 };
  const rows = sources.map((s) => {
    if (
      !s ||
      typeof s.source !== "string" ||
      !s.source ||
      !Number.isInteger(s.entries) ||
      s.entries < 0 ||
      !(s.latest_at === null ||
        (Number.isFinite(s.latest_at) && s.latest_at >= 0 && s.latest_at <= nowMs))
    )
      throw new Error("bad_collection_steady_input");
    let state: keyof typeof counts;
    if (s.entries === 0 || s.latest_at === null) state = "no_data";
    else if (nowMs - s.latest_at <= FRESH_MS) state = "fresh";
    else if (nowMs - s.latest_at <= STALE_MS) state = "stale";
    else state = "overdue";
    counts[state]++;
    return { source: s.source, entries: s.entries, latest_at: s.latest_at, state };
  });
  const verdict =
    rows.length === 0
      ? "no_sources"
      : counts.overdue + counts.no_data > 0
        ? "not_steady"
        : counts.stale > 0
          ? "degraded"
          : "steady";
  return {
    ok: true as const,
    verdict,
    acceptance: verdict === "steady" ? ("pass" as const) : ("fail" as const),
    counts,
    sources: rows,
    source_count: rows.length,
    total_entries: rows.reduce((sum, r) => sum + r.entries, 0),
    thresholds: { fresh_within_hours: 36, stale_within_days: 7 },
    checked_at: nowMs,
    ignition: "commander_order_only" as const,
    sellable: 0 as const,
  };
}
