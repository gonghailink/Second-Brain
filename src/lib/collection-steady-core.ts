// Collection steady-run acceptance (器官线, 2026-12-23): catalogue
// counts alone never proved collection is running steady. Per-source
// freshness verdict against daily cadence: fresh <=36h, stale <=7d,
// overdue >7d, no_data = zero entries / no latest. Acceptance passes
// only when every source is fresh. Read-only; ignition stays commander
// order; sellable=0 until licence/pricing gates clear.
export const FRESH_MS = 36 * 3600_000;
export const STALE_MS = 7 * 24 * 3600_000;
const MAX_ROWS = 4096;
const ROW_KEYS = ["source", "entries", "latest_at"] as const;

export type CollectionSourceRow = {
  source: string;
  entries: number;
  latest_at: number | null;
};

// Rows arrive from a stored/DB face: read each field once from an
// own-enumerable data descriptor. Inherited fields read absent,
// accessors are refused without being called, and hidden/symbol/
// ghost keys refuse the row — a polluted row cannot impersonate a
// producer row or change values between validation and use.
function snapshotRow(raw: unknown): CollectionSourceRow {
  const bad: () => never = () => { throw new Error("bad_collection_steady_input"); };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) bad();
  const keys = Reflect.ownKeys(raw as object);
  if (keys.length !== ROW_KEYS.length) bad();
  const out: Record<string, unknown> = {};
  for (const k of ROW_KEYS) {
    const d = Object.getOwnPropertyDescriptor(raw as object, k);
    if (!d || !d.enumerable || !("value" in d))
      throw new Error("bad_collection_steady_input");
    out[k] = d.value;
  }
  const source = out.source;
  if (typeof source !== "string" || !source || source.length > 256 ||
      /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(source)) bad();
  return out as CollectionSourceRow;
}

export function evaluateCollectionSteady(
  sources: CollectionSourceRow[],
  nowMs: number,
) {
  if (!Array.isArray(sources) || sources.length > MAX_ROWS ||
      !Number.isFinite(nowMs) || nowMs <= 0)
    throw new Error("bad_collection_steady_input");
  // Array face: only index data descriptors (+length) may ride along.
  if (Reflect.ownKeys(sources).length !== sources.length + 1)
    throw new Error("bad_collection_steady_input");
  for (const k of Reflect.ownKeys(sources)) {
    if (k === "length") continue;
    const d = typeof k === "string" ? Object.getOwnPropertyDescriptor(sources, k) : undefined;
    if (!d || !d.enumerable || !("value" in d) ||
        !/^(0|[1-9]\d*)$/.test(k as string) || Number(k) >= sources.length)
      throw new Error("bad_collection_steady_input");
  }
  const counts = { fresh: 0, stale: 0, overdue: 0, no_data: 0 };
  const seen = new Set<string>();
  const rows = sources.map((raw) => {
    const s = snapshotRow(raw);
    if (
      seen.has(s.source) ||
      !Number.isInteger(s.entries) ||
      s.entries < 0 || s.entries > 1_000_000_000_000 ||
      !(s.latest_at === null ||
        (Number.isFinite(s.latest_at) && s.latest_at >= 0 && s.latest_at <= nowMs))
    )
      throw new Error("bad_collection_steady_input");
    seen.add(s.source);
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
