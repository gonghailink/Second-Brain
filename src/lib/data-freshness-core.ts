// Data freshness check per-source cadence (器官线, 2026-12-23):
// steady_acceptance judges every source by one uniform 36h/7d ruler,
// so a monthly source 20 days old reads "overdue" while it is well
// inside its own rhythm — and a daily source 6 days old hides as
// merely "stale". This face judges age against each source's own
// expected interval: fresh <=1x, grace <=1.5x, stale <=3x, overdue
// >3x, no_data = zero entries / no latest. Acceptance passes only
// when every source is fresh; attention names overdue/no_data.
// Read-only; ignition commander order only; sellable=0.
const DAY_MS = 86400_000;

export type FreshnessRow = {
  source: string;
  entries: number;
  latest_at: number | null;
  expected_interval_days: number;
};

export function evaluateDataFreshness(sources: FreshnessRow[], nowMs: number) {
  if (!Array.isArray(sources) || !Number.isFinite(nowMs) || nowMs <= 0)
    throw new Error("bad_data_freshness_input");
  const counts = { fresh: 0, grace: 0, stale: 0, overdue: 0, no_data: 0 };
  const seen = new Set<string>();
  const rows = sources.map((s) => {
    if (
      !s ||
      typeof s.source !== "string" ||
      !s.source ||
      seen.has(s.source) ||
      !Number.isInteger(s.entries) ||
      s.entries < 0 ||
      !Number.isFinite(s.expected_interval_days) ||
      s.expected_interval_days <= 0 ||
      s.expected_interval_days > 366 ||
      !(s.latest_at === null ||
        (Number.isFinite(s.latest_at) && s.latest_at >= 0 && s.latest_at <= nowMs))
    )
      throw new Error("bad_data_freshness_input");
    seen.add(s.source);
    if (s.entries === 0 || s.latest_at === null) {
      counts.no_data++;
      return {
        source: s.source, entries: s.entries, latest_at: s.latest_at,
        expected_interval_days: s.expected_interval_days,
        age_days: null, age_ratio: null, next_due_at: null,
        state: "no_data" as const,
      };
    }
    const ageMs = nowMs - s.latest_at;
    const ratio = ageMs / (s.expected_interval_days * DAY_MS);
    const state =
      ratio <= 1 ? "fresh" : ratio <= 1.5 ? "grace" : ratio <= 3 ? "stale" : "overdue";
    counts[state]++;
    return {
      source: s.source, entries: s.entries, latest_at: s.latest_at,
      expected_interval_days: s.expected_interval_days,
      age_days: ageMs / DAY_MS, age_ratio: ratio,
      next_due_at: s.latest_at + s.expected_interval_days * DAY_MS,
      state: state as keyof typeof counts,
    };
  });
  const verdict =
    rows.length === 0
      ? "no_sources"
      : counts.overdue + counts.no_data > 0
        ? "not_fresh"
        : counts.grace + counts.stale > 0
          ? "degraded"
          : "fresh";
  const ratios = rows.map((r) => r.age_ratio).filter((v): v is number => v !== null);
  return {
    ok: true as const,
    verdict,
    acceptance: verdict === "fresh" ? ("pass" as const) : ("fail" as const),
    counts,
    attention: rows
      .filter((r) => r.state === "overdue" || r.state === "no_data")
      .map((r) => r.source),
    worst_age_ratio: ratios.length ? Math.max(...ratios) : null,
    sources: rows,
    source_count: rows.length,
    total_entries: rows.reduce((sum, r) => sum + r.entries, 0),
    bands: { fresh_max_ratio: 1, grace_max_ratio: 1.5, stale_max_ratio: 3 },
    checked_at: nowMs,
    ignition: "commander_order_only" as const,
    sellable: 0 as const,
  };
}
